package luoyinfu.deepseek.repository;

import org.springframework.stereotype.Service;

import java.util.*;

@Service
public class InMessageChatMemoryRepository implements ChatHistoryRepository{

    private final Map<String, Set<String>> conversationIds = new HashMap<>();

    @Override
    public void save(String type, String conversationId) {
        //判断是否存在这个type，如果不存在，就创建一个空的list
        conversationIds.computeIfAbsent(type,k->new HashSet<>());

        //将id加入list中
        conversationIds.get(type).add(conversationId);

    }

    @Override
    public List<String> getIdsByType(String type) {
        return new ArrayList<>(conversationIds.getOrDefault(type,new HashSet<>()));
    }


}
