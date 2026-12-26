package luoyinfu.deepseek.controller;


import lombok.RequiredArgsConstructor;
import luoyinfu.deepseek.repository.ChatHistoryRepository;
import org.springframework.ai.chat.memory.ChatMemory;
import org.springframework.ai.chat.messages.Message;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RequiredArgsConstructor
@RestController
@RequestMapping("/ai/service/history")
public class ServiceHistoryController {

    private final ChatMemory chatMemory;

    private final ChatHistoryRepository chatHistoryRepository;

    @GetMapping("/{type}")
    public List<String> getChatHistory(@PathVariable String type){
        return chatHistoryRepository.getIdsByType(type);
    }

    @GetMapping("/{type}/{chatId}")
    public List<Map<String, String>> getMessageChatMemoryRepository(@PathVariable String type,@PathVariable String chatId){
        List<Message> messages = chatMemory.get(chatId);
        List<Map<String, String>> collect = messages.stream().map(s->Map.of( s.getMessageType().getValue(),s.getText()))
                .toList();
        return collect;
    }
}
