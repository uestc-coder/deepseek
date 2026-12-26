package luoyinfu.deepseek.conf;



import luoyinfu.deepseek.constant.PromptConstant;
import luoyinfu.deepseek.tools.ServiceTools;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.client.advisor.MessageChatMemoryAdvisor;
import org.springframework.ai.chat.client.advisor.SimpleLoggerAdvisor;
import org.springframework.ai.chat.client.advisor.vectorstore.QuestionAnswerAdvisor;
import org.springframework.ai.chat.memory.ChatMemory;
import org.springframework.ai.chat.memory.InMemoryChatMemoryRepository;
import org.springframework.ai.chat.memory.MessageWindowChatMemory;
import org.springframework.ai.chat.prompt.ChatOptions;
import org.springframework.ai.openai.OpenAiChatModel;
import org.springframework.ai.openai.OpenAiEmbeddingModel;
import org.springframework.ai.vectorstore.SearchRequest;
import org.springframework.ai.vectorstore.SimpleVectorStore;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class MyConfiguration {

    @Bean
    public ChatMemory chatMemory(){
        return MessageWindowChatMemory.builder()
                .chatMemoryRepository(new InMemoryChatMemoryRepository())
                .maxMessages(30)
                .build();
    }

    @Bean("chatClient")
    public ChatClient chatClient(OpenAiChatModel model,ChatMemory chatMemory){
        return ChatClient.builder(model)
                .defaultOptions( ChatOptions.builder().model("qwen3.8-omni-flash"))
                        .defaultSystem(PromptConstant.CHAT_PROMPT)
                .defaultAdvisors(new SimpleLoggerAdvisor(), MessageChatMemoryAdvisor.builder(chatMemory).build())
                .build();
    }


    @Bean("gameChatClient")
    public ChatClient gameChatClient(OpenAiChatModel model,ChatMemory chatMemory){
        return ChatClient.builder(model)
                .defaultSystem(PromptConstant.GAME_PROMPT)
                .defaultAdvisors(new SimpleLoggerAdvisor(), MessageChatMemoryAdvisor.builder(chatMemory).build())
                .build();
    }


    @Bean("serviceChatClient")
    public ChatClient serviceChatClient(OpenAiChatModel model, ChatMemory chatMemory, ServiceTools serviceTools){
        return ChatClient.builder(model)
                .defaultSystem(PromptConstant.SERVICE_PROMPT)
                .defaultAdvisors(new SimpleLoggerAdvisor(), MessageChatMemoryAdvisor.builder(chatMemory).build())
                .defaultTools(serviceTools)
                .build();
    }
    //创建一个向量数据库
    @Bean("vectorStore")
    public  SimpleVectorStore vectorStore(OpenAiEmbeddingModel embeddingModel){
        return  SimpleVectorStore.builder(embeddingModel).build();

    }

    //创建一个向量数据库GPT
    @Bean("vectorStoreChatClient")
    public ChatClient vectorStoreChatClient(OpenAiChatModel model,ChatMemory chatMemory,SimpleVectorStore vectorStore){

        return ChatClient.builder(model)
                .defaultSystem(PromptConstant.VECTOR_STORE_PROMPT)
                .defaultAdvisors(new SimpleLoggerAdvisor(), MessageChatMemoryAdvisor.builder(chatMemory).build())
                .defaultAdvisors( QuestionAnswerAdvisor.builder(vectorStore).searchRequest(SearchRequest.builder()
                        .topK(3).similarityThreshold(0.2).build()).build())

                .build();
    }

}
